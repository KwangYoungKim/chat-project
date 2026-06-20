package com.mychat.controller;

import java.sql.Date;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.mychat.domain.ChatMessage;
import com.mychat.repository.ChatMessageRepository;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/chat")
public class ChatHistoryController {

    private final ChatMessageRepository messageRepository;

    @GetMapping("/history")
    public List<ChatMessage> getHistory(
            @RequestParam Long roomId,
            @RequestParam(required = false) String date
    ) {
        if (date == null || date.isEmpty()) {
            return messageRepository.findByRoomId(roomId);
        }

        LocalDate d = LocalDate.parse(date);
        LocalDateTime start = d.atStartOfDay();
        LocalDateTime end = d.plusDays(1).atStartOfDay();

        return messageRepository.findByRoomIdAndCreatedAtBetween(roomId, start, end);
    }

    @GetMapping("/history/dates")
    public List<LocalDate> getHistoryDates(@RequestParam Long roomId) {
        return messageRepository.findDistinctHistoryDates(roomId)
                .stream()
                .map(Date::toLocalDate)
                .toList();
    }
}